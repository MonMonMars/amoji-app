import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { classifyMicError, micIssueCopy, type MicIssue } from '../lib/mic-recovery';
import type { Lang } from '../lib/prefs';

/**
 * ORDERING CONTRACT for the chat mic.
 *
 * The owner's report — "it worked before, now the address bar shows the mic is
 * blocked" — is the exact shape of a `getUserMedia` call that no longer runs in
 * the click task. Chrome/WebKit reject that with `NotAllowedError`. Mocked
 * getUserMedia tests cannot see it, because the mock resolves wherever it is
 * called. So these guards read the shipped source and assert the ordering the
 * real browser depends on:
 *
 *   1. the hero mic tap reaches `reacquireMicForVoiceMode()` with no `await`
 *      in front of it;
 *   2. inside that helper, the previous Silero capture is released BEFORE the
 *      probe, and the probe is started in the same task (before any await);
 *   3. `probeMic()` itself issues `getUserMedia` synchronously.
 *
 * Honest limitation: this is a source-shape test, not a browser test. It
 * proves nobody inserted an await on the path; it cannot prove the browser
 * honoured the gesture. That needs a real device.
 */

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');
/**
 * Comments explain the rule; they must not be able to satisfy it. Both prose
 * forms are stripped before any "is there an await here" assertion, because
 * this file has already been fooled once by a comment that named the helper.
 */
const code = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/[^\n]*/gm, '');

describe('chat mic keeps getUserMedia inside the tap task', () => {
  it('does not await anything before the mic tap probes getUserMedia', () => {
    const chat = read('components/ChatPanel.tsx');
    const start = chat.indexOf('const mic = () => {');
    expect(start).toBeGreaterThan(-1);
    const slice = chat.slice(start, chat.indexOf('const micCopy ='));
    // The probe runs from a synchronously invoked async IIFE, not a timer.
    const iife = slice.indexOf('void (async () => {');
    const adoption = slice.indexOf('await reacquireMicForVoiceMode()');
    expect(iife).toBeGreaterThan(-1);
    expect(adoption).toBeGreaterThan(iife);
    // Nothing is awaited between the tap handler and the probe: the first await
    // in the tap task IS the adoption of `reacquireMicForVoiceMode()`, so
    // getUserMedia still runs inside the gesture.
    expect(code(slice.slice(0, iife))).not.toMatch(/\bawait\b/);
    expect(code(slice.slice(iife, adoption))).not.toMatch(/\bawait\b/);
  });

  it('releases the old capture before probing, in the same task', () => {
    const pre = read('lib/mic-preflight.ts');
    const start = pre.indexOf('export async function reacquireMicForVoiceMode');
    expect(start).toBeGreaterThan(-1);
    const fn = pre.slice(start);
    const release = fn.indexOf('releaseMicCaptureNow()');
    const probe = fn.indexOf('probeMic()');
    // First await STATEMENT, not the word "await" in the comment above it.
    const firstAwait = fn.search(/^\s*await\b/m);
    expect(release).toBeGreaterThan(-1);
    expect(probe).toBeGreaterThan(-1);
    expect(firstAwait).toBeGreaterThan(-1);
    // Release first, probe second, and both before the first await.
    expect(release).toBeLessThan(probe);
    expect(probe).toBeLessThan(firstAwait);
  });

  it('issues getUserMedia with no await in front of it (one owner)', () => {
    const pre = read('lib/mic-preflight.ts');
    const start = pre.indexOf('export function probeMic');
    expect(start).toBeGreaterThan(-1);
    const wrapper = pre.slice(start, pre.indexOf('async function runProbe'));
    // The single-flight wrapper is synchronous: it hands back the probe promise.
    expect(wrapper).not.toContain('await');
    expect(wrapper).toContain('runProbe()');

    // The probe itself now lives in the ENGINE (`probeMicPermission`), which
    // takes the lease and requests the stream with nothing awaited in front.
    const engine = read('lib/mic-engine.ts');
    const fnStart = engine.indexOf('export function probeMicPermission');
    expect(fnStart).toBeGreaterThan(-1);
    const fn = engine.slice(fnStart, engine.indexOf('/* ---', fnStart));
    const capture = fn.indexOf('requestCaptureStream(lease)');
    expect(capture).toBeGreaterThan(-1);
    // The capture is the operand of the probe's single await, so the call
    // still happens inside the tap task.
    expect(fn.slice(0, capture)).toMatch(/await\s*$/);
    expect(code(fn.slice(0, fn.indexOf('await requestCaptureStream')))).not.toMatch(/\bawait\b/);

    // getUserMedia itself lives in ONE place now: lib/voice-session.ts. The
    // call must not follow an await inside that function.
    const session = read('lib/voice-session.ts');
    const fnStart2 = session.indexOf('export function requestCaptureStream');
    expect(fnStart2).toBeGreaterThan(-1);
    const fn2 = session.slice(fnStart2, session.indexOf('/* ---', fnStart2));
    const gum = fn2.indexOf('.getUserMedia');
    expect(gum).toBeGreaterThan(-1);
    expect((fn2.slice(0, gum).match(/\bawait\b/g) ?? []).length).toBe(0);
    // It is called, not merely described.
    expect(fn2).toMatch(/gum\.call\(devices/);
  });

  it('tears a late-arriving VAD stream down instead of leaking it', () => {
    const vad = read('lib/vad.ts');
    expect(vad).toContain('export function releaseMicCaptureNow');
    // destroy() runs in this task, not deferred into a promise callback
    expect(vad).toMatch(/export function releaseMicCaptureNow[\s\S]*?prev\.destroy\(\)/);
    // An in-flight MicVAD.new() from before the release must not become active.
    expect(vad).toContain('vadEpoch');
    expect(vad).toMatch(/epoch !== vadEpoch[\s\S]*?micVad\.destroy\(\)/);
  });
});

describe('a constraint failure is not reported as a permission denial', () => {
  it('classifies OverconstrainedError as our own constraint problem', () => {
    const named = (name: string) => classifyMicError(Object.assign(new Error(name), { name }));
    expect(named('OverconstrainedError')).toBe('constraint');
    expect(named('ConstraintNotSatisfiedError')).toBe('constraint');
    expect(named('DeviceInUseError')).toBe('busy');
    // No capture hardware is a different, honest message.
    expect(named('NotFoundError')).toBe('no-device');
  });

  it('has copy for it in all four languages', () => {
    const langs: Lang[] = ['en', 'yue', 'zh', 'ja'];
    const en = micIssueCopy('constraint' as MicIssue, 'en', { apple: false, standalone: false });
    expect(en.title.length).toBeGreaterThan(3);
    expect(en.retry).not.toBeNull();
    expect(en.reload).toBeNull();
    for (const lang of langs) {
      const copy = micIssueCopy('constraint' as MicIssue, lang, { apple: false, standalone: false });
      expect(copy.title.length).toBeGreaterThan(0);
      expect(copy.body.length).toBeGreaterThan(0);
    }
  });
});
