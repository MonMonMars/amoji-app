import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEV_PAGES } from '../../../scripts/check-store-bundle.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAGE = path.resolve(here, '../public/mic-check.html');

/**
 * The owner's iPhone mic has failed for seven fix rounds and we cannot attach a
 * debugger to it. public/mic-check.html is the one-tap page that prints the raw
 * truth (recorder state timeline, track mute/ended events, blob, STT response).
 * This test only guards that the page ships and keeps the evidence it exists for.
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
      'navigator.audioSession',
      'navigator.clipboard.writeText',
      'document.execCommand',
      'https://amoji-voice.monmonmars.workers.dev/stt?lang=yue',
    ];
    for (const needle of mustContain) {
      expect(html, `mic-check.html lost: ${needle}`).toContain(needle);
    }
  });

  it('is not one of the named QA pages, so the store gate still scans it', () => {
    expect(DEV_PAGES).not.toContain('mic-check.html');
  });
});
