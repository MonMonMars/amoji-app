import { describe, expect, it, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEV_PAGES,
  DIAGNOSTIC_PAGES,
  stripDiagnosticPages,
} from '../scripts/store-bundle.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAGE = path.resolve(here, '../public/mic-check.html');

/**
 * The owner's iPhone mic failed for seven fix rounds and we cannot attach a
 * debugger to it. `public/mic-check.html` is the one-tap page that prints the
 * raw truth (recorder state timeline, track mute/ended events, blob, STT
 * response). These tests guard two separate things:
 *
 *   1. the page keeps the evidence it exists to capture, and
 *   2. the page never ships in the store bundle -- it is a real file in
 *      `public/`, so Next copies it verbatim into every export tree.
 *
 * (2) is the trap: not being in `DEV_PAGES` does NOT keep a page out of the
 * store build. `DEV_PAGES` are dev mirrors that only exist while `pnpm dev`
 * runs; a permanent file in `public/` needs an explicit strip.
 */
describe('public/mic-check.html ships as a self-contained mic diagnostic', () => {
  it('exists in public/, which Next copies verbatim into the Pages artifact', () => {
    expect(fs.existsSync(PAGE)).toBe(true);
  });

  it('is one self-contained file: no external scripts, styles or imports', () => {
    const html = fs.readFileSync(PAGE, 'utf8');
    expect(html).not.toMatch(/<script[^>]+src=/i);
    expect(html).not.toMatch(/<link[^>]+href=/i);
  });

  it('keeps the evidence the page exists to capture', () => {
    const html = fs.readFileSync(PAGE, 'utf8');
    const mustContain = [
      '<pre id="log"',
      'white-space: pre-wrap',
      'font-size: 15px',
      'width=device-width',
      '開咪高峰',
      '複製全部',
      'getUserMedia({ audio: true })',
      'MediaRecorder.isTypeSupported',
      'new MediaRecorder(stream)',
      'dataavailable',
      'onmute',
      'onunmute',
      'onended',
      'STATE TIMELINE',
      'SECOND TURN',
      'navigator.audioSession',
      'navigator.clipboard.writeText',
      'document.execCommand',
      'https://amoji-voice.monmonmars.workers.dev/stt?lang=yue',
    ];
    for (const needle of mustContain) {
      expect(html, `mic-check.html lost: ${needle}`).toContain(needle);
    }
  });
});

describe('Pages-only diagnostics are stripped from the store bundle', () => {
  const temps: string[] = [];

  afterEach(() => {
    for (const dir of temps.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
  });

  it('lists mic-check.html as a diagnostic, not as a dev-page mirror', () => {
    expect(DIAGNOSTIC_PAGES).toContain('mic-check.html');
    // DEV_PAGES are dev mirrors only; a permanent public/ file belongs in the
    // diagnostic list, where the store build actually strips it.
    expect(DEV_PAGES).not.toContain('mic-check.html');
  });

  it('removes the diagnostic from an export tree and leaves everything else', () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'amoji-store-strip-'));
    temps.push(out);
    // The real page plus a neighbouring artifact that must survive.
    fs.copyFileSync(PAGE, path.join(out, 'mic-check.html'));
    fs.writeFileSync(path.join(out, 'index.html'), '<html></html>', 'utf8');

    const removed = stripDiagnosticPages(out);

    expect(removed).toEqual(['mic-check.html']);
    expect(fs.existsSync(path.join(out, 'mic-check.html'))).toBe(false);
    expect(fs.existsSync(path.join(out, 'index.html'))).toBe(true);
  });

  it('is a no-op when the diagnostic is absent, so a web build is untouched', () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'amoji-store-strip-'));
    temps.push(out);
    fs.writeFileSync(path.join(out, 'index.html'), '<html></html>', 'utf8');
    expect(stripDiagnosticPages(out)).toEqual([]);
    expect(fs.existsSync(path.join(out, 'index.html'))).toBe(true);
  });
});
