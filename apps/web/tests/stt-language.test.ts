/**
 * J-180: one selected UI language is one STT request language.
 * Cantonese stays `yue`. The Worker must not retry auto/zh/en.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { languageHint } from '../lib/speech-to-text';
import { sttRequestLang } from '../lib/stt-language';

const worker = readFileSync(
  join(__dirname, '../../../server/amoji-proxy/worker.js'),
  'utf8',
);

describe('STT language model (J-180)', () => {
  it('maps the selected UI language onto one request token', () => {
    expect(sttRequestLang('yue')).toBe('yue');
    expect(sttRequestLang('zh')).toBe('zh');
    expect(sttRequestLang('en')).toBe('en');
    expect(sttRequestLang('ja')).toBe('ja');
    expect(sttRequestLang(undefined)).toBe('auto');
    expect(languageHint('yue')).toBe(sttRequestLang('yue'));
  });

  it('does not remap Cantonese to Mandarin or English', () => {
    expect(sttRequestLang('yue')).not.toBe('zh');
    expect(sttRequestLang('yue')).not.toBe('en');
    expect(languageHint('yue')).toBe('yue');
  });

  it('locks the Worker to one selected-language attempt with task transcribe', () => {
    const start = worker.indexOf('function sttAttempts');
    const end = worker.indexOf('function json(', start);
    const attempts = worker.slice(start, end);
    expect(attempts).toContain("task: 'transcribe'");
    expect(attempts).toContain('language: lang');
    expect(attempts).toContain("mode: lang");
    expect(attempts).not.toContain("language: 'zh'");
    expect(attempts).not.toContain("language: 'yue'");
    expect(attempts).not.toContain("language: 'en'");
    // Selected language is one object. Auto exists only when no language was sent.
    expect(attempts.match(/return \[\{ input:/g)?.length).toBe(2);
  });
});
