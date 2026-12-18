// The device capability verdict behind the hero mic (lib/audio-capability.ts).
//
// Owner 2026-12-07: "both voice and mic not working in my iphone safari, but
// both working in my PC chrome". The old code inferred "the mic works" from one
// constructor (`webkitSpeechRecognition`), which exists on iPhone Safari and
// cannot carry a continuous chat session — so the button lit up and heard
// nothing. These tests pin the real rule:
//
//   iPhone Safari → the RECORDER path (mp4), even though SpeechRecognition is
//                   present in the global object;
//   PC Chrome     → the SpeechRecognition path, unchanged;
//   no getUserMedia → none, so the button can say so instead of glowing.

import { describe, expect, it } from 'vitest';

import {
  audioPlatformOf,
  capabilityFromEnv,
  captureNeedsTranscriber,
  chooseRecorderMime,
  recorderMimeCandidates,
  type AudioEnv,
} from '../lib/audio-capability';

const IPHONE_SAFARI_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const CHROME_PC_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const ANDROID_CHROME_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
/** iPhone Chrome (CriOS): WKWebView — no SpeechRecognition, same recorder STT path as Safari. */
const IPHONE_CHROME_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.103 Mobile/15E148 Safari/604.1';

/** Safari's real answer set: mp4 only, no webm encoder. */
const safariMimes = (mime: string) => mime.startsWith('audio/mp4');
/** Chrome's real answer set. */
const chromeMimes = (mime: string) => mime.startsWith('audio/webm') || mime.startsWith('audio/mp4') || mime.startsWith('audio/ogg');

const env = (over: Partial<AudioEnv>): AudioEnv => ({
  userAgent: IPHONE_SAFARI_UA,
  maxTouchPoints: 5,
  hasSpeechRecognition: true,
  hasMediaRecorder: true,
  hasGetUserMedia: true,
  hasAudioElement: true,
  isTypeSupported: safariMimes,
  ...over,
});

describe('audioPlatformOf', () => {
  it('reads iPhone, iPadOS-desktop and PC Chrome apart', () => {
    expect(audioPlatformOf(IPHONE_SAFARI_UA, 5)).toBe('ios');
    expect(audioPlatformOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', 5)).toBe('ios');
    expect(audioPlatformOf(CHROME_PC_UA, 0)).toBe('chrome-desktop');
    expect(audioPlatformOf(ANDROID_CHROME_UA, 5)).toBe('android');
  });
});

describe('chooseRecorderMime', () => {
  it('asks Safari for mp4 first and never hands it webm', () => {
    expect(chooseRecorderMime('ios', safariMimes)).toBe('audio/mp4');
  });
  it('asks Chrome for webm/opus first', () => {
    expect(chooseRecorderMime('chrome-desktop', chromeMimes)).toBe('audio/webm;codecs=opus');
  });
  it('returns null when the browser accepts none of the candidates', () => {
    expect(chooseRecorderMime('ios', () => false)).toBeNull();
  });
  it('still offers a platform default when isTypeSupported is missing', () => {
    expect(chooseRecorderMime('ios', undefined)).toBe('audio/mp4');
    expect(chooseRecorderMime('chrome-desktop', undefined)).toBe('audio/webm');
  });
  it('keeps mp4 ahead of webm on iOS even if both are supported', () => {
    const order = recorderMimeCandidates('ios');
    expect(order.indexOf('audio/mp4')).toBeLessThan(order.indexOf('audio/webm;codecs=opus'));
  });
});

describe('capabilityFromEnv — the iPhone Safari verdict', () => {
  it('chooses the recorder on iOS even though SpeechRecognition exists', () => {
    const cap = capabilityFromEnv(env({}));
    expect(cap.capture).toBe('recorder');
    expect(cap.recorderMime).toBe('audio/mp4');
    expect(cap.speechRecognition).toBe(true);
    expect(captureNeedsTranscriber(cap)).toBe(true);
    expect(cap.captureBlocked).toBeNull();
  });

  it('falls back to the recogniser only when an old iOS has no recorder', () => {
    const cap = capabilityFromEnv(env({ hasMediaRecorder: false }));
    expect(cap.capture).toBe('speech-recognition');
    expect(cap.recorderMime).toBeNull();
  });

  it('reports "none" honestly when the phone cannot capture at all', () => {
    const noGum = capabilityFromEnv(env({ hasGetUserMedia: false }));
    expect(noGum.capture).toBe('none');
    expect(noGum.captureBlocked).toBe('no-capture');

    const noRecorderNoSpeech = capabilityFromEnv(
      env({ hasMediaRecorder: false, hasSpeechRecognition: false }),
    );
    expect(noRecorderNoSpeech.capture).toBe('none');
    expect(noRecorderNoSpeech.captureBlocked).toBe('no-transcriber');
  });

  it('reports "none" when MediaRecorder exists but rejects every audio mime', () => {
    const cap = capabilityFromEnv(env({ isTypeSupported: () => false, hasSpeechRecognition: false }));
    expect(cap.capture).toBe('none');
  });
});

describe('capabilityFromEnv — iPhone Chrome (CriOS)', () => {
  it('uses recorder → /stt when SpeechRecognition is absent (WKWebView)', () => {
    const cap = capabilityFromEnv({
      userAgent: IPHONE_CHROME_UA,
      maxTouchPoints: 5,
      hasSpeechRecognition: false,
      hasMediaRecorder: true,
      hasGetUserMedia: true,
      hasAudioElement: true,
      isTypeSupported: safariMimes,
    });
    expect(audioPlatformOf(IPHONE_CHROME_UA, 5)).toBe('ios');
    expect(cap.platform).toBe('ios');
    expect(cap.capture).toBe('recorder');
    expect(cap.speechRecognition).toBe(false);
    expect(captureNeedsTranscriber(cap)).toBe(true);
  });
});

describe('capabilityFromEnv — PC Chrome must not change', () => {
  it('keeps the SpeechRecognition path and never demands a transcriber', () => {
    const cap = capabilityFromEnv({
      userAgent: CHROME_PC_UA,
      maxTouchPoints: 0,
      hasSpeechRecognition: true,
      hasMediaRecorder: true,
      hasGetUserMedia: true,
      hasAudioElement: true,
      isTypeSupported: chromeMimes,
    });
    expect(cap.capture).toBe('speech-recognition');
    expect(captureNeedsTranscriber(cap)).toBe(false);
  });

  it('uses the recorder on desktop Chrome only when the recogniser is absent', () => {
    const cap = capabilityFromEnv({
      userAgent: CHROME_PC_UA,
      maxTouchPoints: 0,
      hasSpeechRecognition: false,
      hasMediaRecorder: true,
      hasGetUserMedia: true,
      hasAudioElement: true,
      isTypeSupported: chromeMimes,
    });
    expect(cap.capture).toBe('recorder');
  });
});
