import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { capabilityFromEnv } from '../lib/audio-capability';
import { speechProbeRoute } from '../lib/voice-session';

/**
 * THE SAMPLE TAP MUST NOT GRAB THE MICROPHONE (owner 2026-12-08, "380 still
 * mic not working"; 2026-12-07, "both voice and mic not working in my iphone
 * safari, but both working in my PC chrome").
 *
 * `preOpenExtras()` — run by "Test my sound" — used to call `allowMic()`. On an
 * Apple device that opened `getUserMedia` in the same gesture as the TTS start,
 * then (after the `.374` path) released it and started the recognizer. iOS
 * shares one `AVAudioSession`: the sample went silent, the mic could not open,
 * and the session latched in `playAndRecord` so TTS stayed on the earpiece.
 *
 * The sample tap is not the owner asking to be listened to. Only the named
 * microphone button (item 2) may capture. This file pins that, and pins the
 * Apple speech self-test onto MediaRecorder → `/stt`.
 */

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');
const gate = () => read('components/PreChatAudioGate.tsx');

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/** The whole body of `preOpenExtras` — the sample tap's side effects. */
function preOpenExtrasBody(): string {
  const src = gate();
  const start = src.indexOf('const preOpenExtras = useCallback');
  expect(start).toBeGreaterThan(-1);
  const end = src.indexOf('}, [allowLocation]);', start);
  expect(end).toBeGreaterThan(start);
  return src.slice(start, end);
}

/** The `playSample` handler — what the Test-my-sound button actually runs. */
function playSampleBody(): string {
  const src = gate();
  const start = src.indexOf('const playSample = useCallback');
  expect(start).toBeGreaterThan(-1);
  const end = src.indexOf('}, [lang, markPlaying, preOpenExtras, stopMop]);', start);
  expect(end).toBeGreaterThan(start);
  return src.slice(start, end);
}

describe('the sample tap never acquires the microphone', () => {
  it('preOpenExtras primes speakers and location, never a capture', () => {
    const body = preOpenExtrasBody();
    // Every way a capture can start in this app.
    expect(body).not.toContain('allowMic');
    expect(body).not.toContain('reacquireMicForVoiceMode');
    expect(body).not.toContain('requestMic');
    expect(body).not.toContain('beginCapture');
    expect(body).not.toContain('getUserMedia');
    expect(body).not.toContain('probeSpeech');
    // The speaker unlock it exists for must stay.
    expect(body).toContain('primeAudioForChatEnter()');
  });

  it('the Test-my-sound handler only plays audio', () => {
    const body = playSampleBody();
    expect(body).toContain('preOpenExtras()');
    expect(body).toContain('testVoiceChain');
    expect(body).not.toContain('allowMic');
    expect(body).not.toContain('reacquireMicForVoiceMode');
  });

  it('the mic button is the one place a capture starts', () => {
    // Explicit item-2 tap, with the speech self-test attached to that tap.
    expect(gate()).toContain('onClick={() => void allowMic({ testSpeech: true })}');
    // And entry re-probes in its own gesture (never blocks entry on failure).
    const enter = gate().slice(gate().indexOf('const enter = useCallback'), gate().indexOf('const continueLabel'));
    expect(enter).toContain('await requestMic()');
  });
});

/**
 * On an Apple touch device the self-test must record a short clip and post it
 * to `/stt`; the recognizer is not constructed there at all.
 */
describe('the Apple speech self-test uses the recorder, never the recognizer', () => {
  const iphone = capabilityFromEnv({
    userAgent: IPHONE_UA,
    maxTouchPoints: 5,
    hasSpeechRecognition: true,
    hasMediaRecorder: true,
    hasGetUserMedia: true,
    hasAudioElement: true,
    isTypeSupported: () => true,
  });
  const chrome = capabilityFromEnv({
    userAgent: CHROME_UA,
    maxTouchPoints: 0,
    hasSpeechRecognition: true,
    hasMediaRecorder: true,
    hasGetUserMedia: true,
    hasAudioElement: true,
    isTypeSupported: () => true,
  });

  it('selects recorder → /stt on iPhone and recognition on PC Chrome', () => {
    expect(iphone.capture).toBe('recorder');
    expect(speechProbeRoute(iphone)).toBe('recorder');
    expect(chrome.capture).toBe('speech-recognition');
    expect(speechProbeRoute(chrome)).toBe('recognition');
    // An iPad in desktop mode is still Apple (maxTouchPoints > 1).
    const ipad = { ...iphone, platform: 'ios' as const };
    expect(speechProbeRoute(ipad)).toBe('recorder');
  });

  it('wires the recorder probe on the Apple route, inside the mic tap', () => {
    const src = gate();
    expect(src).toContain('speechProbeRoute()');
    // An Apple tap does ONE capture operation: the engine's recorder ladder
    // stands in for the get-and-release preflight probe, and returns before it.
    const recorderBranch = src.indexOf("if (opts?.testSpeech && route === 'recorder')");
    const recorderProbe = src.indexOf('probeMicInput({');
    const preflight = src.indexOf('reacquireMicForVoiceMode();');
    const recognitionBranch = src.indexOf("if (route === 'recognition')");
    const recognizerProbe = src.indexOf('probeSpeechInputDetail(lang)');
    expect(recorderBranch).toBeGreaterThan(-1);
    expect(recorderProbe).toBeGreaterThan(recorderBranch);
    // …and the Apple branch leaves before the preflight probe is requested.
    const appleReturn = src.indexOf("return outcome.captured ? 'granted' : 'denied';", recorderProbe);
    expect(appleReturn).toBeGreaterThan(recorderProbe);
    expect(preflight).toBeGreaterThan(appleReturn);
    // The recognizer probe is reachable ONLY behind the recognition route.
    expect(recognitionBranch).toBeGreaterThan(preflight);
    expect(recognizerProbe).toBeGreaterThan(recognitionBranch);
  });
});
