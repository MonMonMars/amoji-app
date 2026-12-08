import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { micIssueFromRecognitionError } from '../lib/mic-recovery';
import { probeMic } from '../lib/mic-preflight';
import { listenContinuous } from '../lib/listen';
import {
  beginCapture,
  CAPTURE_CONFLICT,
  captureSnapshot,
  constructRecognizer,
  requestCaptureStream,
  __resetVoiceSessionForTests,
} from '../lib/voice-session';

/**
 * THE EXCLUSIVE-CAPTURE INVARIANT (owner 2026-12-08: "380 still mic not
 * working"; earlier "Mic still not working on iPhone, only work on PC").
 *
 * iOS Safari keeps ONE `AVAudioSession` per page. Two capture clients — a
 * `getUserMedia` probe plus `webkitSpeechRecognition`, or the recognizer plus
 * a Silero VAD — leave the session latched in `playAndRecord`: the mic returns
 * `audio-capture`/`not-allowed` and HTML5 `<audio>` is muted. Chrome
 * multiplexes capture, so the same code works there.
 *
 * `lib/voice-session.ts` makes the second client unrepresentable: one lease,
 * one `getUserMedia` call site, one recognizer constructor. These tests are the
 * contract; they fail on the pre-rewrite code (which had no session at all).
 */

const web = join(__dirname, '..');

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) sourceFiles(full, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) && !/\.d\.ts$/.test(name)) {
      out.push(full);
    }
  }
  return out;
}

/** Comments explain a rule; they must never be able to satisfy it. */
const strip = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/[^\n]*/gm, '');

class FakeRecognition {
  static instances: FakeRecognition[] = [];
  lang = '';
  interimResults = false;
  maxAlternatives = 1;
  continuous = false;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error?: string }) => void) | null = null;
  onend: (() => void) | null = null;
  constructor() {
    FakeRecognition.instances.push(this);
  }
  start(): void {}
  stop(): void {}
  abort(): void {}
}

beforeEach(() => {
  FakeRecognition.instances = [];
  vi.stubGlobal('window', { SpeechRecognition: FakeRecognition });
});

afterEach(() => {
  __resetVoiceSessionForTests();
  vi.unstubAllGlobals();
});

describe('one capture lease at a time', () => {
  it('grants the first capture and refuses a second', () => {
    const first = beginCapture('probe', 'test:first');
    expect(first).not.toBeNull();
    expect(captureSnapshot()).toMatchObject({ kind: 'probe', owner: 'test:first' });

    // The guard throws in dev/test — that is what stops this bug returning.
    expect(() => beginCapture('recognition', 'test:second')).toThrow(CAPTURE_CONFLICT);

    first!.release();
    expect(captureSnapshot()).toBeNull();
    expect(beginCapture('recognition', 'test:second')).not.toBeNull();
  });

  it('a stale lease cannot release a newer capture', () => {
    const first = beginCapture('probe', 'test:first')!;
    __resetVoiceSessionForTests();
    const second = beginCapture('recorder', 'test:second')!;
    first.release();
    // The old lease belongs to an earlier id; the live one must survive.
    expect(captureSnapshot()).toMatchObject({ id: second.id, owner: 'test:second' });
  });

  it('refuses to construct a recognizer unless it holds the recognition lease', () => {
    const recorder = beginCapture('recorder', 'test:recorder')!;
    // Even with a valid lease in hand, a recognizer cannot start beside a mic
    // stream (this is the chat-room VAD + recognition shape).
    expect(() => constructRecognizer(recorder)).toThrow(/requires a recognition lease/);
    expect(FakeRecognition.instances).toHaveLength(0);
    recorder.release();

    const recognition = beginCapture('recognition', 'test:recognition')!;
    expect(constructRecognizer(recognition)).toBeInstanceOf(FakeRecognition);
    recognition.release();
  });

  it('refuses a capture stream without a live lease', () => {
    const lease = beginCapture('probe', 'test:stream')!;
    lease.release();
    expect(() => requestCaptureStream(lease)).toThrow(CAPTURE_CONFLICT);
  });

  it('the chat room never constructs a recognizer while a stream is live', () => {
    // Something already owns the device (a probe, a recorder turn, a VAD).
    const stream = beginCapture('recorder', 'test:stream')!;
    const reasons: Array<string | undefined> = [];
    const handle = listenContinuous('en', {
      onFinal: () => {},
      onEnd: (reason) => reasons.push(reason),
    });
    // The honest answer is "busy" — and no recognizer was constructed at all.
    expect(reasons).toEqual(['audio-capture']);
    expect(FakeRecognition.instances).toHaveLength(0);
    handle.stop();
    stream.release();
  });

  it('a live recognizer session refuses a probe instead of opening twice', async () => {
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn() } });
    (globalThis as { window?: unknown }).window = {
      SpeechRecognition: FakeRecognition,
      isSecureContext: true,
    };
    const handle = listenContinuous('en', { onFinal: () => {} });
    expect(FakeRecognition.instances).toHaveLength(1);
    // probeMic would be the second capture client; the guard says so loudly.
    await expect(probeMic()).rejects.toThrow(CAPTURE_CONFLICT);
    expect(micIssueFromRecognitionError('audio-capture')).toBe('busy');
    handle.stop();
  });
});

describe('the app has exactly one capture owner', () => {
  const files = [
    ...sourceFiles(join(web, 'lib')),
    ...sourceFiles(join(web, 'components')),
    ...sourceFiles(join(web, 'app')),
  ].map((file) => ({ file, rel: file.slice(web.length + 1), src: strip(readFileSync(file, 'utf8')) }));

  it('only voice-session.ts calls mediaDevices.getUserMedia', () => {
    const callers = files
      .filter(({ rel }) => rel !== join('lib', 'voice-session.ts'))
      .filter(({ src }) => /\.getUserMedia\s*\(/.test(src))
      .map(({ rel }) => rel);
    expect(callers).toEqual([]);
    const owner = files.find(({ rel }) => rel === join('lib', 'voice-session.ts'));
    expect(owner?.src).toMatch(/\.getUserMedia/);
  });

  it('only voice-session.ts constructs a SpeechRecognition', () => {
    const constructors = files
      .filter(({ src }) => /new\s+(webkit)?SpeechRecognition\s*\(/.test(src))
      .map(({ rel }) => rel);
    expect(constructors).toEqual([]);
    // The constructor lookup lives in the session (and in the capability probe,
    // which only asks "does this browser have one?").
    const outside = files
      .filter(({ rel }) => !['lib/voice-session.ts', 'lib/audio-capability.ts'].includes(rel.replace(/\\/g, '/')))
      .filter(({ src }) => /webkitSpeechRecognition/.test(src))
      .map(({ rel }) => rel);
    expect(outside).toEqual([]);
  });
});
